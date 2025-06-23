import {IBranch, ICategory, IService, IServiceStaff} from "@/modules/integrations/y2clients/interfaces/IBranch";

export interface ICacheData {
    branches: IBranch[];
    lastSync: string;
    version: string;
}

import * as fs from 'fs/promises';
import * as path from 'path';
import { YClientsDataFetcher } from './YClientsDataFetcher';
import { Logger } from '@/modules/logger/Logger';
import { LoggerFactory } from '@/modules/logger/LoggerFactory';

export class JsonCacheService {
    private logger: Logger;
    private cacheFilePath: string;
    private backupDir: string;
    private cache: ICacheData | null = null;

    constructor(
        private dataFetcher: YClientsDataFetcher,
        cacheDir: string = './data/cache'
    ) {
        this.logger = LoggerFactory.create(this.constructor.name);
        this.cacheFilePath = path.join(cacheDir, 'yclients_cache.json');
        this.backupDir = path.join(cacheDir, 'backups');

        this.ensureDirectories();
    }

    private async ensureDirectories(): Promise<void> {
        try {
            await fs.mkdir(path.dirname(this.cacheFilePath), { recursive: true });
            await fs.mkdir(this.backupDir, { recursive: true });
        } catch (error) {
            this.logger.error('Ошибка создания директорий кэша', error as Error);
        }
    }

    async syncAll(): Promise<void> {
        this.logger.info('Начинаем полную синхронизацию в JSON кэш');

        try {
            await this.createBackup();

            const branchesData = await this.dataFetcher.fetchAllBranchesData();

            const newCache: ICacheData = {
                branches: branchesData,
                lastSync: new Date().toISOString(),
                version: '1.0.0'
            };

            await this.saveCache(newCache);

            this.cache = newCache;

            this.logger.info(`Синхронизация завершена: ${branchesData.length} филиалов`);

        } catch (error) {
            this.logger.error('Ошибка синхронизации', error as Error);

            await this.restoreFromBackup();
            throw error;
        }
    }


    async loadCache(): Promise<ICacheData> {
        if (this.cache) {
            return this.cache;
        }

        try {
            const cacheContent = await fs.readFile(this.cacheFilePath, 'utf-8');
            this.cache = JSON.parse(cacheContent);

            this.logger.info(`Кэш загружен: ${this.cache!.branches.length} филиалов, последняя синхронизация: ${this.cache!.lastSync}`);

            return this.cache!;

        } catch (error) {
            this.logger.warn('Кэш не найден или поврежден, нужна синхронизация', error as Error);

            this.cache = {
                branches: [],
                lastSync: new Date(0).toISOString(),
                version: '1.0.0'
            };

            return this.cache;
        }
    }


    async searchServices(branchId: number, query: string): Promise<IService[]> {
        const cache = await this.loadCache();
        const branch = cache.branches.find(b => b.id === branchId);

        if (!branch) {
            this.logger.warn(`Филиал ${branchId} не найден в кэше`);
            return [];
        }

        const normalizedQuery = query.toLowerCase().trim();
        const keywords = normalizedQuery.split(/\s+/).filter(word => word.length > 2);

        return branch.services.filter(service => {
            if (!service.active) return false;

            const category = branch.categories.find(c => c.id === service.category_id);
            const categoryName = category?.title || '';

            const searchText = `${service.title} ${categoryName} ${service.comment}`.toLowerCase();

            return keywords.every(keyword => searchText.includes(keyword));
        });
    }

    async getBranchCategories(branchId: number): Promise<ICategory[]> {
        const cache = await this.loadCache();
        const branch = cache.branches.find(b => b.id === branchId);

        return branch?.categories || [];
    }

    async getCategoryServices(branchId: number, categoryId: number): Promise<IService[]> {
        const cache = await this.loadCache();
        const branch = cache.branches.find(b => b.id === branchId);

        if (!branch) return [];

        return branch.services.filter(service =>
            service.category_id === categoryId && service.active
        );
    }


    async getServiceById(branchId: number, serviceId: number): Promise<IService | null> {
        const cache = await this.loadCache();
        const branch = cache.branches.find(b => b.id === branchId);

        if (!branch) return null;

        return branch.services.find(service => service.id === serviceId) || null;
    }


    async getStaffForService(branchId: number, serviceId: number): Promise<IServiceStaff[]> {
        const service = await this.getServiceById(branchId, serviceId);
        return service?.staff || [];
    }


    async getStaffById(branchId: number, serviceId: number, staffId: number): Promise<IServiceStaff | null> {
        const service = await this.getServiceById(branchId, serviceId);
        if (!service) return null;

        return service.staff.find(staff => staff.id === staffId) || null;
    }

    async getBranchById(branchId: number): Promise<IBranch | null> {
        const cache = await this.loadCache();
        return cache.branches.find(b => b.id === branchId) || null;
    }


    async getCategoryName(branchId: number, categoryId: number): Promise<string> {
        const cache = await this.loadCache();
        const branch = cache.branches.find(b => b.id === branchId);

        if (!branch) return 'Неизвестная категория';

        const category = branch.categories.find(c => c.id === categoryId);
        return category?.title || 'Неизвестная категория';
    }


    async searchServicesEnhanced(branchId: number, query: string): Promise<Array<{
        service: IService;
        categoryName: string;
        priceRange: string;
        staffCount: number;
        minPrice: number;
    }>>
    {
        const services = await this.searchServices(branchId, query);
        const categoryName = async (categoryId: number) => await this.getCategoryName(branchId, categoryId);

        const enhanced = await Promise.all(services.map(async service => {
            // Вычисляем минимальную цену из цен мастеров
            const staffPrices = service.staff
                .map(s => s.price?.min || s.price?.min || service.price_max)
                .filter(p => p > 0);

            const minPrice = staffPrices.length > 0 ? Math.min(...staffPrices) : 0;
            const priceRange = minPrice > 0 ? `${minPrice}-${service.price_max}₽` : `до ${service.price_max}₽`;

            return {
                service,
                categoryName: await categoryName(service.category_id),
                priceRange,
                staffCount: service.staff.length,
                minPrice
            };
        }));

        return enhanced.sort((a, b) => {
            if (a.staffCount !== b.staffCount) {
                return b.staffCount - a.staffCount;
            }
            return a.minPrice - b.minPrice;
        });
    }

    private async saveCache(cache: ICacheData): Promise<void> {
        const cacheJson = JSON.stringify(cache, null, 2);
        await fs.writeFile(this.cacheFilePath, cacheJson, 'utf-8');
        this.logger.debug(`Кэш сохранен в ${this.cacheFilePath}`);
    }

    private async createBackup(): Promise<void> {
        try {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const backupPath = path.join(this.backupDir, `cache_backup_${timestamp}.json`);

            await fs.copyFile(this.cacheFilePath, backupPath);

            this.logger.debug(`Создан бэкап: ${backupPath}`);

            await this.cleanupOldBackups();

        } catch (error) {
            this.logger.warn('Не удалось создать бэкап', error as Error);
        }
    }

    private async restoreFromBackup(): Promise<void> {
        try {
            const backupFiles = await fs.readdir(this.backupDir);
            const sortedBackups = backupFiles
                .filter(file => file.startsWith('cache_backup_') && file.endsWith('.json'))
                .sort()
                .reverse();

            if (sortedBackups.length > 0) {
                const latestBackup = path.join(this.backupDir, sortedBackups[0]);
                await fs.copyFile(latestBackup, this.cacheFilePath);

                this.logger.info(`Восстановлен кэш из бэкапа: ${sortedBackups[0]}`);

                this.cache = null;
                await this.loadCache();
            }

        } catch (error) {
            this.logger.error('Не удалось восстановить из бэкапа', error as Error);
        }
    }

    private async cleanupOldBackups(): Promise<void> {
        try {
            const backupFiles = await fs.readdir(this.backupDir);
            const backups = backupFiles
                .filter(file => file.startsWith('cache_backup_') && file.endsWith('.json'))
                .sort()
                .reverse();

            const toDelete = backups.slice(1);

            for (const backup of toDelete) {
                await fs.unlink(path.join(this.backupDir, backup));
            }

            if (toDelete.length > 0) {
                this.logger.debug(`Удалено старых бэкапов: ${toDelete.length}`);
            }

        } catch (error) {
            this.logger.warn('Не удалось очистить старые бэкапы', error as Error);
        }
    }

    async clearCache(): Promise<void> {
        this.cache = null;

        try {
            await fs.unlink(this.cacheFilePath);
            this.logger.info('Кэш очищен');
        } catch (error) {
            this.logger.warn('Файл кэша не найден', error as Error);
        }
    }

    async getRawData(): Promise<ICacheData> {
        return await this.loadCache();
    }
}