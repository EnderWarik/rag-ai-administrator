import {Logger} from '@/modules/logger/Logger';
import {LoggerFactory} from '@/modules/logger/LoggerFactory';
import {YClientsAPI} from "@/modules/integrations/y2clients/YClientsAPI";
import {IBranch, ICategory, IService} from "@/modules/integrations/y2clients/interfaces/IBranch";
import {BRANCHES} from "@/modules/integrations/y2clients/sync-data/constants";

export class YClientsDataFetcher {
    private logger: Logger;
    private yclientsAPI: YClientsAPI;

    constructor(yclientsAPI: YClientsAPI) {
        this.logger = LoggerFactory.create(this.constructor.name);
        this.yclientsAPI = yclientsAPI;
    }

    async fetchAllBranchesData(): Promise<IBranch[]> {
        const branches: IBranch[] = [];

        for (const branchInfo of BRANCHES) {
            try {
                this.logger.info(`Загружаем данные для филиала ${branchInfo.name} (ID: ${branchInfo.id})`);

                const branchData = await this.fetchBranchData(branchInfo.id);

                branches.push({
                    ...branchInfo,
                    categories: branchData.categories,
                    services: branchData.services
                });

                this.logger.info(`Данные для филиала ${branchInfo.name} загружены: ${branchData.categories.length} категорий, ${branchData.services.length} услуг`);

                await this.delay(1000);

            } catch (error) {
                this.logger.error(`Ошибка загрузки данных для филиала ${branchInfo.name}`, error as Error);
                branches.push({
                    ...branchInfo,
                    categories: [],
                    services: []
                });
            }
        }

        return branches;
    }

    async fetchBranchData(branchId: number): Promise<{categories: ICategory[], services: IService[]}> {
        const categoriesResponse = await this.yclientsAPI.makeRequest(`/company/${branchId}/service_categories/`);

        if (!categoriesResponse.success || !categoriesResponse.data) {
            throw new Error(`Не удалось получить категории для филиала ${branchId}`);
        }

        const categories: ICategory[] = categoriesResponse.data.map((cat: any) => ({
            id: cat.id,
            title: cat.title
        }));


        const allServices: IService[] = [];

        for (const category of categories) {
            try {
                this.logger.debug(`Загружаем услуги для категории ${category.title} (ID: ${category.id})`);

                const servicesResponse = await this.yclientsAPI.makeRequest(
                    `/company/${branchId}/services?category_id=${category.id}`
                );

                if (servicesResponse.success && servicesResponse.data) {
                    const categoryServices: IService[] = servicesResponse.data.map((service: any) => ({
                        id: service.id,
                        title: service.title,
                        category_id: category.id,
                        price_max: service.price_max || 0,
                        comment: service.comment || '',
                        active: service.active === 1 || service.active === true,
                        duration: service.duration || 0,
                        staff: (service.staff || []).map((staffMember: any) => ({
                            id: staffMember.id,
                            name: staffMember.name,
                            price: staffMember.price ? {
                                min: staffMember.price.min || 0,
                                max: staffMember.price.max || 0
                            } : null
                        }))
                    }));

                    allServices.push(...categoryServices);
                    this.logger.debug(`Загружено ${categoryServices.length} услуг для категории ${category.title}`);
                }

                await this.delay(500);


            } catch (error) {
                this.logger.error(`Ошибка загрузки услуг для категории ${category.title}`, error as Error);
            }
        }

        return {
            categories,
            services: allServices
        };
    }

    private delay(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}
